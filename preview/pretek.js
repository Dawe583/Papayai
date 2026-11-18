/* Brána přetékání textu a obsahu. Vlna 18, dráha DB (docs/41-vlna18.md,
   oddíl 3.2, B1).

   CO MĚŘÍ

   Otevře SESTAVENOU appku (file:// nad index.html) na třech šířkách
   (402, 768 a 1440), projde třicet pohledů přes window.Etalon.app.jdi()
   se zkušebními daty z vyrobData() (vyříznuto ze zdroje projdi.js
   jako ve stul.js) a na každém pohledu ve dvou stavech (výchozí a
   rozbaleno) se ptá, jestli nějaký inkoust nebo kontejner leží tam,
   kde ho oko nečeká. Nález je jedna z šesti tříd:

     A  částečně oříznuto     text, ze kterého nerolující předek s overflow
                              ukázal 0 až 98 procent, bez výpustky a bez
                              line-clamp
     B  vytekl z desky        inkoust přes border box nejbližšího předka
                              s pozadím, obrázkem nebo stínem o víc než 1 bod
     C  v oblouku rohu        inkoust uvnitř čtvrtkruhu rohu desky (účinný
                              rádius podle CSS Backgrounds 3, pilulka na
                              polovinu výšky), tolerance 2 body, rohy pod 6
                              bodů se nepočítají
     D  mimo okno             inkoust vodorovně mimo 0 až W bez vodorovného
                              roleru nad sebou
     E  kontejner             prvek s vlastním pozadím širší než 8 bodů, jehož
                              VIDITELNÝ border box přesahuje okno nebo
                              nejbližší nadřazenou desku o víc než 1 bod
     F  nesoustředný pár      rodič se stínem a rádiusem nad 8, dítě s rádiusem
                              nad 4 mimo pilulky, abs(vnější minus odsazení
                              minus vnitřní) nad 2 body

   PROČ PRÁVĚ TYHLE TŘÍDY. Davidovo zadání vlny 18 je "perfektně
   čitelné", a sonda2 (scratchpad/pretek/sonda2.js) ukázala, že hrubé
   měření boxů hlásí 191 nálezů, z nichž po zpřesnění zbylo 37: měřil se
   box prvku místo inkoustu, rádius pilulky 9999 doslova, jen nejbližší
   ořezávající předek a stav před dojedVse(). Tahle brána měří inkoust
   z Range nad každým textovým uzlem, svisle sražený na em-box (řádkový
   box segmentu je 44 bodů, písmo 18), a viditelný obdélník jako průnik
   se VŠEMI ořezávajícími předky včetně rolovacích a svg a s oknem;
   plocha 0 je neviditelný text (sbalená harmonika, reel) a nehlásí se.

   NA KLID ANIMACÍ SE NEČEKÁ. Sonda4 (scratchpad/pretek4/klid.json)
   změřila, že document.getAnimations() bez běžící animace nenastane
   na žádném z 90 měření (strop 2 s, medián 2003 ms; na každém pohledu
   běží nejméně jedna smyčka, na Radaru 12, ve Vzorníku 72). Brána by
   tedy platila 2 s na pohled a nic by se nezměnilo. Čeká se jako
   sonda3: 450 ms po jdi(), dojedVse(), 120 ms.

   STRUKTURÁLNÍ VÝJIMKA REELU BYLA ODSTRANĚNA (17. LISTOPADU 2026).
   Původně se text uvnitř .odo .d .col vyjímal z třídy A a B: okno .odo .d
   mělo výšku 1em a overflow: hidden mechanikou válce (pohyb.css, oddíl
   RASTR ŘÁDKY), sousední číslice ve sloupci .col byly skryté záměrně a
   ukazovaly 1 procento, což sonda3 hlásila jako A 18 (402 a 1440) a A 9
   (768). Odometr obzoru je ale nově v React pracovním prostoru
   preview/ui/workspaces/Runway.jsx a má jiný tvar DOM, takže sestavená
   appka na tento selektor nic nepotká a výjimka by byla trvale mrtvá.
   Byla proto smazána, ne nahrazena; text, který skutečně přetéká, se
   nadále počítá jako nález třídy A nebo B. Výjimka .celo-tok a
   .s-radar .deska-bok u třídy B zůstává.

   DVA STAVY NA POHLED. (1) Výchozí, jak přijde po jdi(). (2) Rozbaleno:
   .otevrena všem .q-harmonika uvnitř .view.on, klik na první
   .q-karta-hlava v .view.on (Clients), druhá poloha každého .q-volic
   (dnes 0 voličů, měří se až s C6), 700 ms, dojedVse(). Stavy se hlásí
   zvlášť. Naměřeno sondou R před vznikem brány: Nastavení rozbaleno
   A 0, B 0, C 0, E 0 na 402 i 1440 (8 harmonik, těla 185 až 615 bodů).

   KOMBINACE A LAŤKY. V dráze (PRETEK_KUZE=plochy) jen Surface Den;
   jinak oba skutečné vzhledy nové konzole, Surface Den a Surface Noc.
   Stará volba skla už v appce nemění materiál. Laťky A, B, C, D a E
   zůstávají nula mimo pojmenované výjimky ve VYJIMKY_PRETEK.
   Rohatka preview/pretek-rohatka.json drží počet unikátních
   klíčů na třídu, obrazovku a kombinaci a seznam klíčů; přepisuje se
   jen s PRETEK_ZNOVU=1; brána padá při růstu počtu nebo při klíči, který
   v rohatce není. Mrtvá výjimka je nález jako v check.js.

   VÝSTUP. Tabulka po třídách a obrazovkách (na kombinaci a stav), JSON
   s obdélníky v PRETEK_OUT (výchozí /tmp/etalon-dev/pretek.json),
   s PRETEK_SNIMKY=1 překryvy pohledů s nálezem na první šířce tamtéž.

     node preview/pretek.js                       plný běh, čtyři kombinace
     PRETEK_KUZE=plochy node preview/pretek.js    dráha, jen Surface Den
     PRETEK_ZNOVU=1 node preview/pretek.js        přepíše rohatku
     PRETEK_SIRKY=402,768,1440,1024,1920          jiné šířky (hlavní agent)
     PAPAYAI_OUT=... PRETEK_ZDROJ=...             zmrazená kopie sestavení a zdrojů

   ZÁKLAD, NAMĚŘENO 4. ZÁŘÍ prvním během brány nad zmrazenou kopií
   sestavení (scratchpad/base0/strom, táž kopie, nad kterou běžela
   sonda3 pro scratchpad/base0/pretek-base.txt), tři šířky, oba stavy,
   zdroje dat ze stromu commitu 798f1db. Čísla jsou unikátní klíče bez
   šířky; v závorce se stavem (výchozí a rozbaleno zvlášť), tak je
   nese rohatka:

     Surface Den    A 0   B 3 (5)   C 5 (10)   D 0   E 2 (4)   F 28 (56)
     Surface Noc    tytéž klíče jako Den, do jednoho
     sklo Den       A 0   B 0       C 0        D 0   E 0       F 9 (18)
     sklo Noc       tytéž klíče jako sklo Den

     B  osa y nad studnou kresby na Klientech (rozptyl, 100k, jen 1440
        a jen výchozí stav; rozbalená karta ho schová) a na Výhledu
        (čára, 2M), číslo ve středu slunce na Provozu (2,5 bodu)
     C  Termíny .stats.ctyri číslo v horním rohu r 26 (3,5 bodu),
        procento v posledním řádku seznamu Termínů (2,6) a hodnota
        v posledním řádku Kalendáře (2,2, jen 1440), procenta trychtýře
        na Zakázkách v dolních rozích r 18 (4,9 a 2,8, jen 1440)
     E  lepivý nadpis skupiny v .q-seznam.prejezdovy na Termínech
        (16 bodů na 402, 24 na 768); odznak značky na Výhledu je
        přiznaná výjimka
     F  v Surface 28 párů, nejčastěji .stats r 26 s odsazením 12 a .stat
        r 26 (čeká se 14), studna kresby r 18 v plátu r 26 s odsazením
        12 (čeká se 14), odznak reflektoru r 18 v dlaždici r 26
        s odsazením 16 (čeká se 10); ve skle 9 párů

   PROTI SONDĚ3 (pretek-base.txt: 162 nálezů, 20 klíčů) se liší jen
   tím, co brána měří jinak záměrně: A 108 tam bylo 54 textů reelu
   na 402, 768 a 1440 (klíče "d" jsou třída .odo .d, ne atribut svg),
   tady vyňaté selektorem a hlášené počtem; E deska "vzorek kal-nalez"
   (vzorek legendy otočený o 45 stupňů, obalový obdélník lže) a
   "q-karta v q-kolotoc" (karta oříznutá oknem kolotoče) odešly
   s viditelným border boxem a vynecháním otočených prvků; dva klíče
   "In force" s přesahem 16 a 24 jsou tu jeden, protože přesah není
   součást klíče. B a C jsou stejné do posledního klíče.

   Tento historický rozdíl už neplatí: strukturální výjimka reelu byla
   17. listopadu 2026 smazána, protože se odometr přesunul do Reactu
   (viz odstavec výše). Čísla výše zaznamenávají původní měření, ne
   současný stav brány.

   DOBA BĚHU, NAMĚŘENO: dráha (3 šířky, 2 stavy, 1 kombinace) 142 s
   a 144 s ve dvou bězích; plný běh (4 kombinace) 545 s sám a 569 s
   souběžně s check.js a stul.js. Dva běhy nad touž zmrazenou kopií
   dají tytéž klíče; nad živým stromem se mezi dvěma běhy lišily,
   protože jiné dráhy mezitím přepsaly etalon.css a projdi.js a
   přestavěly index.html.
*/
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

const root = process.env.PAPAYAI_OUT
  ? path.resolve(process.env.PAPAYAI_OUT)
  : path.resolve(__dirname, '..');
const ADRESA = 'file://' + path.join(root, 'index.html');
/* Odkud se čte zdroj zkušebních dat (projdi.js a data.js). Výchozí je
   preview/; PRETEK_ZDROJ ukáže na zmrazenou kopii, když se souběžně
   s branou přepisuje strom (4. září: D4 měnila projdi.js a data.js,
   D0 etalon.css, a sestavení se mezi dvěma běhy brány změnilo, takže
   se lišila i čísla; zmrazená kopie index.html přes PAPAYAI_OUT a
   zdroje přes PRETEK_ZDROJ dají dva běhy nad týmž stromem). */
const ZDROJ = process.env.PRETEK_ZDROJ ? path.resolve(process.env.PRETEK_ZDROJ) : __dirname;
const OUT = process.env.PRETEK_OUT || '/tmp/etalon-dev';
const ROHATKA = path.join(__dirname, 'pretek-rohatka.json');
const ZNOVU = !!process.env.PRETEK_ZNOVU;
const SNIMKY = !!process.env.PRETEK_SNIMKY;

/* Tři šířky, ne dvě: sonda4 na 768 našla 1 klíč (E deska, Termíny,
   lepivý nadpis skupiny), který na 402 ani 1440 není (docs/41, 1.3).
   Výšky jsou ty, které měřily sondy, aby se čísla dala porovnat. */
const VYSKY = { 402: 874, 768: 1024, 1024: 900, 1440: 900, 1920: 900 };
const SIRKY = (process.env.PRETEK_SIRKY || '402,768,1440').split(',')
  .map(Number).filter(Boolean);

/* Kombinace kůže a vzhledu. Jméno se používá i jako klíč rohatky. */
const VSECHNY_KOMBINACE = [
  ['app skin-den plochy', 'Surface Den', 'plochy'],
  ['app skin-noc plochy', 'Surface Noc', 'plochy']
];
const KOMBINACE = process.env.PRETEK_KUZE === 'plochy'
  ? VSECHNY_KOMBINACE.slice(0, 1)
  : VSECHNY_KOMBINACE;

/* Třicet pohledů, tentýž seznam jako sonda3, aby se čísla dala
   porovnat se základem. Pohled, kterému jdi() bez id vyhodí chybu,
   se přeskočí a napíše se to. */
const VSECHNY_POHLEDY = ['prehled', 'zakazky', 'kasa', 'vyhled', 'klienti', 'report',
  'radar', 'terminy', 'hromadka', 'nastaveni', 'provoz', 'cashflow', 'pipeline',
  'klient', 'klient-plus', 'dokumenty', 'ridic', 'kalendar', 'automation', 'soukromi', 'sliby',
  'ukony', 'github', 'board', 'hledani', 'nabidky', 'pripojeni',
  'automation-leads', 'automation-sends', 'automation-accounts', 'automation-replies', 'seo'];

// Cileny dobeh po oprave: bez argumentu zustava plna matice.
// Castecny beh nikdy nesmi prepsat spolecnou rohatku.
const vybrane = [...new Set(process.argv.slice(2))];
if (vybrane.some(v => !VSECHNY_POHLEDY.includes(v)) || (vybrane.length && ZNOVU)) {
  throw new Error('Neznamy pohled nebo pokus prepsat rohatku castecnym behem');
}
const POHLEDY = vybrane.length ? vybrane : VSECHNY_POHLEDY;


/* Pojmenované výjimky. Klíč je obrazovka|třída|text; když je text nálezu
   prázdný, použije se jméno CSS třídy (viz klicVyjimky), aby se tři vstupy
   v Nastavení daly pojmenovat zvlášť. Hodnota je věta s důvodem a číslem.
   Výjimka bez nálezu je nález (mrtvá výjimka kryje i to, co vzniklo potom),
   stejně jako VYJIMKY_KONTRAST v check.js. Výjimka platí ve všech kombinacích
   a obou stavech. */
const VYJIMKY_PRETEK = {
  /* 17. listopadu 2026: čtyři původní pojmenované výjimky byly na React
     artifactu změřeny jako mrtvé (žádný nález), proto byly smazány a ne
     nahrazeny. D72 44bodové vstupy Nastavení jsou v React DOM
     reprezentovány jinak a odznak počtu v vyhled už přesah nevykazuje.
     Prázdný seznam zůstává záměrně: kontrola mrtvých výjimek níže dál
     platí, takže budoucí výjimka bez nálezu bránu shodí. */
};

/* Zkušební data. Vyrábějí se ve stránce a v repozitáři z nich neleží
   ani řádek, přesně jako v preview/projdi.js a stul.js: funkce
   vyrobData() se vyřízne ze zdroje projdi.js a pošle do prohlížeče. */
function vyrizniVyrobData() {
  const src = fs.readFileSync(path.join(ZDROJ, 'projdi.js'), 'utf8');
  const zac = src.indexOf('function vyrobData(vstup) {');
  if (zac < 0) return null;
  let hloubka = 0, konec = -1;
  for (let i = src.indexOf('{', zac); i < src.length; i++) {
    const c = src[i];
    if (c === '{') hloubka++;
    else if (c === '}') { hloubka--; if (!hloubka) { konec = i + 1; break; } }
  }
  if (konec < 0) return null;
  try {
    const f = new Function('return (' + src.slice(zac, konec) + ')')();
    return typeof f === 'function' ? f : null;
  } catch (e) {
    return null;
  }
}
const ZDROJ_DAT = fs.readFileSync(path.join(ZDROJ, 'data.js'), 'utf8');
const KLIC = (ZDROJ_DAT.match(/var KLIC = '([^']+)'/) || [])[1] || null;
const VERZE = Number((ZDROJ_DAT.match(/var VERZE = (\d+)/) || [])[1]) || null;

/** Měření jednoho pohledu. BĚŽÍ V PROHLÍŽEČI, nesmí sáhnout na Node.
    Vstup: { W, H, pohled, stav }. Vrací pole nálezů s obdélníky. */
const MER = (ctx) => {
  const out = [];
  const cs = el => getComputedStyle(el);
  const kl = el => (el.getAttribute && el.getAttribute('class')) || '';
  const roluje = el => { const c = cs(el); return /auto|scroll/.test(c.overflowY + c.overflowX); };
  const oreze = el => { const c = cs(el); return c.overflowX !== 'visible' || c.overflowY !== 'visible'; };
  const maPozadi = el => {
    const c = cs(el);
    return (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent')
      || c.backgroundImage !== 'none'
      || (c.boxShadow !== 'none' && !/^rgba\(0, 0, 0, 0\)/.test(c.boxShadow));
  };
  // Kostra se přeskakuje: .screen, .stage, .view a spol. nejsou deska.
  const jeKostra = el => /(^|\s)(screen|stage|view|celo-tok|deska-bok|app|dock|statusbar)(\s|$)/.test(kl(el))
    || el === document.body || el === document.documentElement;
  /* Oprava měření, ne uvolnění laťky: CSS clip rect(0 0 0 0) je klasická
     sr-only pomůcka (app.js:419, knihovna.css:5163). Schránka zůstane 1x1
     pro odečítač, ale oko neuvidí nic; Range přesto vrátí inkoust. check.js
     má pro sr-only výjimku na :1599. 120 nálezů B ("Appearance") je měření
     neviditelné vlastnosti, ne vada kresby; clipped-to-zero se proto počítá
     za neviditelné. Laťka a seznam výjimek zůstávají nedotčeny. */
  const clipped = el => {
    const clip = cs(el).clip;
    if (!clip || clip === 'auto' || clip.indexOf('rect(') !== 0) return false;
    const m = clip.slice(5, -1).split(',').map(x => parseFloat(x) || 0);
    return m.length === 4 && (m[2] <= m[0] || m[1] <= m[3]);
  };
  const videt = el => {
    // Native closed details retain Range rectangles in Chromium but paint no body.
    // Keep the summary measurable; expand the body in the second pass below.
    for (let d = el.parentElement; d; d = d.parentElement) {
      if (d.tagName === 'DETAILS' && !d.open) {
        const summary = d.querySelector(':scope > summary');
        if (!summary || !(summary === el || summary.contains(el))) return false;
      }
    }
    let n = el;
    while (n && n.nodeType === 1) {
      const c = cs(n);
      if (c.display === 'none' || c.visibility === 'hidden' || parseFloat(c.opacity) === 0 || clipped(n)) return false;
      n = n.parentElement;
    }
    return true;
  };
  const prunik = (a, b) => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) });
  const plocha = q => Math.max(0, q.r - q.l) * Math.max(0, q.b - q.t);
  const box = el => { const q = el.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; };
  const okno = { l: 0, t: 0, r: ctx.W, b: ctx.H };
  const obd = q => [Math.round(q.l), Math.round(q.t), Math.round(q.r - q.l), Math.round(q.b - q.t)];
  const desetina = x => Math.round(x * 10) / 10;

  /* Účinné rádiusy [TL, TR, BR, BL] podle CSS Backgrounds 3, oddíl 5.5:
     když se součet sousedních rádiusů nevejde do strany, všechny se
     zmenší týmž činitelem. Pilulka 9999 na výšce 24 má tedy rádius 12,
     ne 9999; sonda2 to počítala doslova a hlásila přesah 4123 bodů. */
  const radiusy = el => {
    const c = cs(el); const q = el.getBoundingClientRect(); const w = q.width, h = q.height;
    const rd = [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius]
      .map(x => { const m = String(x).split(' ')[0]; return m.endsWith('%') ? parseFloat(m) / 100 * w : parseFloat(m) || 0; });
    let f = 1;
    [[rd[0] + rd[1], w], [rd[3] + rd[2], w], [rd[0] + rd[3], h], [rd[1] + rd[2], h]]
      .forEach(([s, L]) => { if (s > 0 && L / s < f) f = L / s; });
    return rd.map(x => x * f);
  };
  // Viditelný obdélník po VŠECH ořezávajících předcích a oknu.
  const viditelnyObd = (el, q) => {
    let v = { ...q }; let h = el.parentElement; let orezNerolujici = null; let orezRolujici = false;
    while (h && h !== document.documentElement) {
      if (oreze(h)) {
        const pred = plocha(v); v = prunik(v, box(h));
        if (plocha(v) < pred - 0.5) { if (roluje(h)) orezRolujici = true; else if (!orezNerolujici) orezNerolujici = h; }
      }
      h = h.parentElement;
    }
    return { v: prunik(v, okno), orezNerolujici, orezRolujici };
  };
  const vRoleruX = el => {
    let h = el.parentElement;
    while (h && h !== document.body) { if (/auto|scroll/.test(cs(h).overflowX)) return true; h = h.parentElement; }
    return false;
  };
  // Deska: nejbližší předek s pozadím (včetně prvku samého), ne kostra, ne roler.
  /* Oprava měření, ne uvolnění laťky: .dock .bok má display:contents
     (apple-components.css:106), tedy žádný box a getBoundingClientRect() nulu.
     Brána ho dřív považovala za desku a počítala přesah panelů (rect
     [274,12,1142,75], px1416 = 274 + 1142 - 0) proti neexistujícímu boxu.
     840 nálezů E je artifact modelu desky, ne reálný přetok; prvky bez boxu
     se proto při hledání desky přeskakují. Laťka a výjimky zůstávají tytéž. */
  const nemaBox = el => {
    const q = el.getBoundingClientRect();
    return cs(el).display === 'contents' || q.width <= 0 || q.height <= 0;
  };
  const najdiPlat = el => {
    let h = el;
    while (h && h !== document.body) {
      if (jeKostra(h)) return null;
      if (!nemaBox(h) && maPozadi(h) && !roluje(h)) return h;
      h = h.parentElement;
    }
    return null;
  };
  const maClamp = c => c.textOverflow === 'ellipsis' || (c.webkitLineClamp && c.webkitLineClamp !== 'none');

  // ---- TEXT (A, B, C, D)
  const uzly = [];
  /* RETARGET 222-V6-37. Legacy kořen .view.on je pod Reactem skrytý:
     appshell.css:12-18 dává .view display:none a visibility:hidden, protože
     AppShell přidává html.papayai-vision-active. videt() proto shodilo KAŽDÝ
     uzel, MER vrátil [] a brána zvedla zelenou tím, že se DOM schoval:
     naměřeno 180 nálezů / exit 1 na legacy buildu proti 0 nálezů / exit 0
     na React buildu. D73 říká, že taková zelená neplatí. Měří se živý
     React pracovní prostor, ne skrytý kontrakt modulů. */
  const koren = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]');
  if (!koren) return { nalezy: [], mereneTexty: 0, merenePrvky: 0 };
  let mereneTexty = 0, merenePrvky = 0;
  const ch = document.createTreeWalker(koren, NodeFilter.SHOW_TEXT);
  let m; while ((m = ch.nextNode())) uzly.push(m);
  for (const n of uzly) {
    const t = n.textContent.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || !videt(el)) continue;
    const c = cs(el); const fsz = parseFloat(c.fontSize) || 14;
    const rg = document.createRange(); rg.setStart(n, 0); rg.setEnd(n, n.textContent.length);
    const rects = [...rg.getClientRects()].filter(q => q.width > 0 && q.height > 0);
    for (const q0 of rects) {
      // em-box: svisle srazit na velikost písma (řádkový box je vyšší o proklad a o přetah fontu)
      const cy = (q0.top + q0.bottom) / 2;
      const q = { l: q0.left, r: q0.right, t: Math.max(q0.top, cy - fsz / 2), b: Math.min(q0.bottom, cy + fsz / 2) };
      const cele = plocha(q); if (cele <= 0) continue;
      const { v, orezNerolujici, orezRolujici } = viditelnyObd(el, q);
      const vid = plocha(v);
      if (vid <= 0) continue;
      mereneTexty++;
      const zaznam = { obrazovka: ctx.pohled, stav: ctx.stav, sirka: ctx.W, cls: kl(el).split(' ')[0], t: t.slice(0, 24), rect: obd(q) };
      /* Původní strukturální výjimka .odo .d .col byla 17. 11. 2026
         odstraněna: odometr obzoru se přesunul do React pracovního
         prostoru preview/ui/workspaces/Runway.jsx a má jiný tvar DOM,
         takže selektor v sestavené appce nic nepotká. Přetékající text
         se proto hlásí jako nález. B dál vynechá jen .celo-tok a
         Radarův .deska-bok: číslo je na desce kreslené pseudo-elementem
         obalu, ne samostatným textovým obdélníkem. */
      const struktur = el.closest('.celo-tok, .s-radar .deska-bok');
      if (orezNerolujici && vid < cele * 0.98 && !maClamp(c)) {
        out.push({ druh: 'A', ...zaznam, plat: kl(orezNerolujici).slice(0, 30), px: Math.round((1 - vid / cele) * 100) });
      }
      // D: mimo okno vodorovně bez vodorovného roleru
      if (!vRoleruX(el) && (q.r > ctx.W + 1 || q.l < -1)) out.push({ druh: 'D', ...zaznam, px: Math.round(Math.max(q.r - ctx.W, -q.l)) });
      const plat = najdiPlat(el);
      if (!plat) continue;
      const pb = box(plat);
      const ven = Math.max(q.r - pb.r, pb.l - q.l, q.b - pb.b, pb.t - q.t);
      if (ven > 1 && !orezRolujici && !struktur) { out.push({ druh: 'B', ...zaznam, plat: kl(plat).slice(0, 30), px: desetina(ven) }); continue; }
      const rd = radiusy(plat);
      const rohy = [[pb.l, pb.t, 1, 1, rd[0]], [pb.r, pb.t, -1, 1, rd[1]], [pb.r, pb.b, -1, -1, rd[2]], [pb.l, pb.b, 1, -1, rd[3]]];
      for (const [cx, cy2, sx, sy, rad] of rohy) {
        if (rad < 6) continue;
        const px = Math.max(q.l, Math.min(cx, q.r)), py = Math.max(q.t, Math.min(cy2, q.b));
        const dx = Math.abs(px - cx), dy = Math.abs(py - cy2);
        if (dx < rad && dy < rad) {
          const vzd = Math.hypot(px - (cx + sx * rad), py - (cy2 + sy * rad));
          if (vzd > rad + 2) { out.push({ druh: 'C', ...zaznam, plat: kl(plat).slice(0, 30), radius: Math.round(rad), px: desetina(vzd - rad) }); break; }
        }
      }
    }
  }

  // ---- KONTEJNERY (E) a PÁRY (F)
  for (const el of koren.querySelectorAll('*')) {
    if (!videt(el)) continue;
    const q = box(el); if (q.r - q.l <= 8 || q.b - q.t <= 0) continue;
    merenePrvky++;
    const c = cs(el);
    if (maPozadi(el) && !jeKostra(el)) {
      /* Měří se VIDITELNÝ border box, tedy po ořezu předky: karta
         v kolotoči, kterou okno kolotoče (overflow hidden) ořízne, není
         přetečení, je to kolotoč. Prvek otočený transformací se
         vynechává: jeho getBoundingClientRect je obalový obdélník
         otočeného čtverce a lže o 41 procent na každou stranu. */
      const otocen = /^matrix\((-?[\d.]+), (-?[\d.]+),/.exec(c.transform);
      const { v } = viditelnyObd(el, q);
      if (plocha(v) > 0 && !(otocen && Math.abs(parseFloat(otocen[2])) > 0.01)) {
        const zaz = { obrazovka: ctx.pohled, stav: ctx.stav, sirka: ctx.W, cls: kl(el).split(' ').slice(0, 2).join(' '), t: (el.textContent || '').trim().slice(0, 20), rect: obd(v) };
        if (!vRoleruX(el) && (v.r > ctx.W + 1 || v.l < -1)) {
          out.push({ druh: 'E okno', ...zaz, px: Math.round(Math.max(v.r - ctx.W, -v.l)) });
        } else {
          const plat = el.parentElement && najdiPlat(el.parentElement);
          if (plat) {
            const pb = box(plat);
            const ven = Math.max(v.r - pb.r, pb.l - v.l, v.b - pb.b, pb.t - v.t);
            if (ven > 1) out.push({ druh: 'E deska', ...zaz, plat: kl(plat).slice(0, 30), px: desetina(ven) });
          }
        }
      }
    }
    /* F: rodič se stínem a rádiusem nad 8, dítě s rádiusem nad 4 mimo
       pilulky. Soustřednost žádá vnitřní = vnější minus odsazení
       (docs/material.md, oddíl 7, bod 3). Tolerance 2 body. */
    // Rádius v procentech (kruh 50 procent) se přepočte na body podle šířky.
    const radiusBody = (hodnota, w) => { const m = String(hodnota).split(' ')[0]; return m.endsWith('%') ? parseFloat(m) / 100 * w : parseFloat(m) || 0; };
    const rO = radiusBody(c.borderTopLeftRadius, q.r - q.l);
    if (rO > 8 && c.boxShadow && c.boxShadow !== 'none') {
      for (const dite of el.children) {
        if (!videt(dite)) continue;
        const cc = cs(dite); const bd = dite.getBoundingClientRect(); if (bd.width <= 0) continue;
        const rI = radiusBody(cc.borderTopLeftRadius, bd.width);
        // Pilulka a kruh se vyjímají: kruh v kruhu je soustředný z definice.
        if (rI <= 4 || rI >= Math.min(bd.width, bd.height) / 2 - 0.5) continue;
        const pad = parseFloat(c.paddingLeft) || 0;
        const ocek = Math.max(rO - pad, 0);
        if (Math.abs(ocek - rI) > 2) {
          out.push({ druh: 'F', obrazovka: ctx.pohled, stav: ctx.stav, sirka: ctx.W,
            cls: kl(el).split(' ')[0], t: kl(dite).split(' ')[0] + ' r' + Math.round(rO) + ' pad' + Math.round(pad) + ' > r' + Math.round(rI),
            rect: obd(box(dite)), px: desetina(Math.abs(ocek - rI)) });
        }
      }
    }
  }
  return { nalezy: out, mereneTexty, merenePrvky };
};

/** Rozbalení pohledu. BĚŽÍ V PROHLÍŽEČI. */
const ROZBAL = () => {
  /* RETARGET 222-V6-37: tentýž živý React kořen jako v MER. Rozbalování
     ve skryté .view.on by se do měření nikdy nepromítlo. */
  const on = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]'); if (!on) return { h: 0, k: 0, vol: 0 };
  let h = 0, k = 0, vol = 0;
  on.querySelectorAll('details:not([open])').forEach(x => { x.open = true; h++; });
  on.querySelectorAll('.q-harmonika:not(.otevrena)').forEach(x => { x.classList.add('otevrena'); h++; });
  on.querySelectorAll('.q-harmonika-hlava[aria-expanded]').forEach(x => x.setAttribute('aria-expanded', 'true'));
  const hl = on.querySelector('.q-karta-hlava'); if (hl) { hl.click(); k++; }
  on.querySelectorAll('.q-volic').forEach(q => { const dily = q.querySelectorAll('.q-volic-dil'); if (dily[1]) { dily[1].click(); vol++; } });
  return { h, k, vol };
};

/** Překryv nálezů do stránky a snímek. */
const PREKRYV = (nal) => {
  const o = document.createElement('div'); o.id = 'pretek-prekryv';
  o.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:99999';
  const barva = { A: 'red', B: 'magenta', C: 'orange', D: 'blue', E: 'blue', F: 'green' };
  nal.forEach(n => {
    const q = document.createElement('div'); const [x, y, w, h] = n.rect;
    q.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;outline:2px solid ' + (barva[n.druh[0]] || 'blue');
    o.appendChild(q);
  });
  const s = document.createElement('div');
  s.style.cssText = 'position:absolute;left:8px;bottom:8px;background:#fff;color:#000;font:12px monospace;padding:4px 6px;border:1px solid #000';
  s.textContent = 'pretek: ' + nal.length + ' nálezů';
  o.appendChild(s); document.body.appendChild(o);
};

/* Klíč nálezu bez šířky: tentýž text na téže desce je jeden nález,
   ať ho vidí jedna šířka nebo tři. Stav je součást klíče, protože
   rozbaleno a výchozí jsou dvě různé obrazovky. */
const trida = n => n.druh[0];
const klicNalezu = n => [n.druh, n.obrazovka, n.stav, n.cls || '', n.plat || '', n.t].join('|');
// Když nález nemá text (t je prázdné u vstupů), použije se CSS třída, aby
// vstupy měly rozlišitelné klíče. Týká se jen budoucích pojmenovaných
// výjimek: čtyři původní byly 17. 11. 2026 pro mrtvost smazány.
const klicVyjimky = n => n.obrazovka + '|' + n.druh + '|' + (n.t || n.cls);

(async () => {
  const zacatek = Date.now();
  const chyby = [];
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: SIRKY[0], height: VYSKY[SIRKY[0]] || 900 }, deviceScaleFactor: 1 });
  await bezSite(p);
  p.on('pageerror', e => chyby.push('CHYBA: ' + e.message));

  const vyrobData = vyrizniVyrobData();
  if (!vyrobData || !KLIC || !VERZE) {
    console.log('CHYBA: vyrobData() se ze zdroje projdi.js nedala vyříznout nebo chybí klíč úložiště');
    await b.close(); process.exit(1);
  }
  await p.addInitScript(vyrobData, { klic: KLIC, verze: VERZE });

  const vse = [];
  const preskoceno = new Set();
  const rozbaleni = {};
  let namerenePohledy = 0, namereneUzly = 0;
  for (const W of SIRKY) {
    const H = VYSKY[W] || 900;
    await p.setViewportSize({ width: W, height: H });
    for (const [tridaTela, jmeno] of KOMBINACE) {
      /* Stránka se otevírá znovu pro každou kombinaci, ne jen pro šířku:
         rozbalený stav (harmoniky .otevrena, rozkliknutá karta) by jinak
         přežil do výchozího stavu další kombinace. Naměřeno 4. září:
         při jednom otevření na šířku hlásil běh v druhé až čtvrté
         kombinaci "harmonik 0", protože už byly otevřené z první. */
      await p.goto(ADRESA);
      await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 20000 })
        .catch(() => chyby.push('CHYBA: appka nenaběhla na ' + W));
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(400);
      await p.evaluate(s => {
        window.Etalon.data.nastav('uvidel', true);
        const z = document.getElementById('zamek'); if (z) z.classList.remove('on');
        document.body.className = s;
      }, tridaTela);
      await p.waitForTimeout(250);
      for (const pohled of POHLEDY) {
        /* RETARGET 222-V6-37: jdi() přepisuje React shell asynchronně.
           Naměřeno na buildu: hned po jdi('prehled') je v data-view ještě
           'prihlaseni' a v data-route také 'prihlaseni', až po 450 ms je
           vše na 'prehled'. Legacy .view.on se přepnul synchronně, React ne.
           Aktivní cestu proto ověřujeme AŽ po čekání na dojezd, ne v témž
           evaluate, jinak by se všechny pohledy falešně přeskočily. */
        try { await p.evaluate(v => window.Etalon.app.jdi(v), pohled); }
        catch (e) { preskoceno.add(pohled); continue; }
        await p.waitForTimeout(450);
        await p.evaluate(() => window.Etalon.app.dojedVse());
        await p.waitForTimeout(120);
        const ok = await p.evaluate(v =>
          document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]')?.getAttribute('data-view') === v,
          pohled);
        if (!ok) { preskoceno.add(pohled); continue; }
        const r1 = await p.evaluate(MER, { W, H, pohled, stav: 'výchozí' });
        namerenePohledy += (r1.mereneTexty + r1.merenePrvky > 0) ? 1 : 0;
        namereneUzly += r1.mereneTexty + r1.merenePrvky;
        r1.nalezy.forEach(n => { n.kombinace = jmeno; vse.push(n); });
        const roz = await p.evaluate(ROZBAL);
        // Co se rozbalilo, se počítá z prvního průchodu; další šířky a
        // kombinace otevírají totéž a sečetly by to vícekrát.
        if (W === SIRKY[0] && jmeno === KOMBINACE[0][1]) rozbaleni[pohled] = roz;
        await p.waitForTimeout(700);
        await p.evaluate(() => window.Etalon.app.dojedVse());
        await p.waitForTimeout(120);
        const r2 = await p.evaluate(MER, { W, H, pohled, stav: 'rozbaleno' });
        namerenePohledy += (r2.mereneTexty + r2.merenePrvky > 0) ? 1 : 0;
        namereneUzly += r2.mereneTexty + r2.merenePrvky;
        r2.nalezy.forEach(n => { n.kombinace = jmeno; vse.push(n); });
        if (SNIMKY && W === SIRKY[0] && (r1.nalezy.length || r2.nalezy.length)) {
          await p.evaluate(PREKRYV, r2.nalezy.concat(r1.nalezy));
          await p.screenshot({ path: path.join(OUT, 'pretek-' + jmeno.replace(/\s+/g, '-') + '-' + pohled + '.png') });
          await p.evaluate(() => { const o = document.getElementById('pretek-prekryv'); if (o) o.remove(); });
        }
      }
    }
  }
  await b.close();
  fs.writeFileSync(path.join(OUT, 'pretek.json'), JSON.stringify(vse, null, 1));

  /* ---- VYHODNOCENÍ ---- */
  const potize = [];
  /* RETARGET 222-V6-37: tvrdé selhání při nulovém měření. Před retargetem
     mířily MER i ROZBAL na skrytou .view.on, videt() shodilo každý uzel a
     brána byla zelená s 0 nálezy / exit 0, zatímco legacy build hlásil
     180 nálezů / exit 1. D73 takovou zelenou odmítá. Když se v celém běhu
     nenaměří ani jeden viditelný text/prvek, nebo žádný pohled, skrytý či
     prázdný DOM už nikdy nemůže projít jako shoda. */
  if (!namerenePohledy) potize.push('měření nenašlo žádný měřitelný pohled (skrytý nebo prázdný DOM)');
  if (!namereneUzly) potize.push('měření nenašlo žádné měřitelné uzly (žádný viditelný text ani prvek)');
  // Unikátní klíče na kombinaci
  const podle = {};
  vse.forEach(n => {
    const k = podle[n.kombinace] = podle[n.kombinace] || { klice: {}, vyjimky: {} };
    if (VYJIMKY_PRETEK[klicVyjimky(n)]) { k.vyjimky[klicVyjimky(n)] = true; return; }
    k.klice[klicNalezu(n)] = (k.klice[klicNalezu(n)] || 0) + 1;
  });

  const pocty = (klice) => {
    const t = {};
    Object.keys(klice).forEach(k => {
      const [druh, obrazovka] = k.split('|');
      const tr = druh[0];
      t[tr] = t[tr] || {}; t[tr][obrazovka] = (t[tr][obrazovka] || 0) + 1;
    });
    return t;
  };

  console.log('===== PŘETÉKÁNÍ, ' + SIRKY.join(', ') + ' na ' + SIRKY.map(w => VYSKY[w] || 900).join(', ') + ' =====');
  if (preskoceno.size) console.log('přeskočené pohledy (jdi() bez id spadlo): ' + [...preskoceno].join(', '));
  const nova = {};
  for (const [, jmeno, kuze] of KOMBINACE) {
    const k = podle[jmeno] || { klice: {}, vyjimky: {} };
    const t = pocty(k.klice);
    nova[jmeno] = { pocty: t, klice: Object.keys(k.klice).sort() };
    console.log('\n--- ' + jmeno + ': unikátních klíčů ' + Object.keys(k.klice).length + ' ---');
    console.log('třída  celkem  po obrazovkách');
    'ABCDEF'.split('').forEach(tr => {
      const o = t[tr] || {};
      const soucet = Object.values(o).reduce((a, x) => a + x, 0);
      console.log('  ' + tr + '    ' + String(soucet).padStart(4) + '    ' +
        Object.entries(o).sort().map(([ob, n]) => ob + ' ' + n).join(', '));
    });
    for (const stav of ['výchozí', 'rozbaleno']) {
      const radky = vse.filter(n => n.kombinace === jmeno && n.stav === stav && !VYJIMKY_PRETEK[klicVyjimky(n)]);
      const uk = {};
      radky.forEach(n => { const kk = klicNalezu(n); uk[kk] = uk[kk] || { n, sirky: new Set() }; uk[kk].sirky.add(n.sirka); });
      console.log('  stav ' + stav + ': ' + Object.keys(uk).length + ' klíčů, ' + radky.length + ' výskytů');
      Object.values(uk).sort((a, c) => klicNalezu(a.n).localeCompare(klicNalezu(c.n))).forEach(({ n, sirky }) => {
        console.log('    ' + n.druh.padEnd(8) + n.obrazovka.padEnd(18) + (n.cls || '(bez třídy)').slice(0, 22).padEnd(23) +
          (n.plat || '').slice(0, 22).padEnd(23) + JSON.stringify(n.t).padEnd(28) +
          (n.radius ? 'r' + n.radius + ' ' : '') + 'px' + n.px + '  [' + [...sirky].sort((x, y) => x - y).join(',') + ']');
      });
    }
    /* Laťky. Surface: A, B, D, E nula mimo výjimky (Den i Noc: Noc mění
       jen barvy a stíny, rádiusy a odsazení jsou tytéž); C nula. Sklo:
       jen rohatka. */
    if (kuze === 'plochy') {
      'ABCDE'.split('').forEach(tr => {
        const soucet = Object.values(t[tr] || {}).reduce((a, x) => a + x, 0);
        if (soucet) potize.push(jmeno + ': třída ' + tr + ' má ' + soucet + ' klíčů, laťka je nula');
      });
    }
  }

  // Mrtvé výjimky
  const zive = new Set();
  Object.values(podle).forEach(k => Object.keys(k.vyjimky).forEach(v => zive.add(v)));
  Object.keys(VYJIMKY_PRETEK).filter(k => POHLEDY.includes(k.split('|')[0])).forEach(k => { if (!zive.has(k)) potize.push('mrtvá výjimka (bez nálezu, k smazání): ' + k); });
  if (zive.size) console.log('\npřiznané výjimky (' + zive.size + '), viz VYJIMKY_PRETEK: ' + [...zive].join(' / '));
  // 17. 11. 2026: kontrola mrtvé strukturální výjimky .odo .d .col odpadla
  // spolu s výjimkou; odometr žije v React pracovním prostoru Runway.jsx.
  const rozb = Object.values(rozbaleni).reduce((a, r) => ({ h: a.h + r.h, k: a.k + r.k, vol: a.vol + r.vol }), { h: 0, k: 0, vol: 0 });
  console.log('rozbaleno na jeden průchod třiceti pohledů: harmonik ' + rozb.h +
    ', karet ' + rozb.k + ', voličů ' + rozb.vol);

  /* Rohatka. Počet unikátních klíčů na třídu, obrazovku a kombinaci
     smí jen klesat a klíč, který v rohatce není, je nový nález. */
  const trvani = Math.round((Date.now() - zacatek) / 1000);
  let stara = null;
  try { stara = JSON.parse(fs.readFileSync(ROHATKA, 'utf8')); } catch (e) { stara = null; }
  if (ZNOVU || !stara) {
    const zapis = stara && !ZNOVU ? stara : { popis: 'Rohatka brány preview/pretek.js. Píše ji PRETEK_ZNOVU=1, ručně se do ní nesahá. '
      + 'Klíč je třída|obrazovka|stav|prvek|plát|text bez šířky.', sirky: SIRKY, doba: {}, kombinace: {} };
    Object.assign(zapis.kombinace, nova);
    zapis.doba[KOMBINACE.length === 1 ? 'dráha' : 'plný běh'] = trvani + ' s';
    fs.writeFileSync(ROHATKA, JSON.stringify(zapis, null, 1) + '\n');
    console.log('\nrohatka ' + (ZNOVU ? 'přepsána' : 'založena') + ': ' + ROHATKA);
  } else {
    for (const [, jmeno] of KOMBINACE) {
      const s = (stara.kombinace || {})[jmeno];
      if (!s) { potize.push('rohatka nemá kombinaci ' + jmeno + ', pořiď ji s PRETEK_ZNOVU=1'); continue; }
      const staraMnozina = new Set(s.klice || []);
      nova[jmeno].klice.forEach(k => { if (!staraMnozina.has(k)) potize.push(jmeno + ': nový klíč mimo rohatku: ' + k); });
      'ABCDEF'.split('').forEach(tr => {
        Object.entries(nova[jmeno].pocty[tr] || {}).forEach(([ob, n]) => {
          const bylo = ((s.pocty || {})[tr] || {})[ob] || 0;
          if (n > bylo) potize.push(jmeno + ': třída ' + tr + ' na ' + ob + ' vzrostla z ' + bylo + ' na ' + n);
        });
      });
    }
  }

  console.log('\nchyby v konzoli: ' + (chyby.length ? chyby.join(' | ') : 'žádné'));
  if (potize.length) { console.log('POTÍŽE (' + potize.length + '):'); potize.forEach(x => console.log('  <<< ' + x)); }
  console.log('nálezů celkem ' + vse.length + ', kombinací ' + KOMBINACE.length + ', šířek ' + SIRKY.length +
    ', pohledů ' + (POHLEDY.length - preskoceno.size) + ', naměřeno pohledů ' + namerenePohledy +
    ', měřitelných uzlů ' + namereneUzly + ', potíží ' + potize.length + ', trvalo ' + trvani + ' s');
  console.log('JSON s obdélníky: ' + path.join(OUT, 'pretek.json'));
  process.exit(potize.length || chyby.length ? 1 : 0);
})();
